import type { BonusScreen } from '../../app/screens';

// 덤 놀이의 작은 그림 (놀이 목록의 카드와 하루 마무리 화면이 함께 쓴다)
const ART: Record<BonusScreen, () => JSX.Element> = { quick: QuickDots, starLine: StarOnLine, balance: LittleScale, numberBoard: LittleBoard, tenPairs: TenCards };

export default function BonusArt({ screen }: { screen: BonusScreen }) {
  const Art = ART[screen];
  return <Art />;
}

// 반짝 세기 그림: 주사위 다섯 눈
function QuickDots() {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      {[
        [10, 10],
        [30, 10],
        [20, 20],
        [10, 30],
        [30, 30],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="5.5" fill="#E0796B" stroke="#8C6B52" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

// 짝 찾아 10 만들기 그림: 겹친 수 카드 두 장 (7과 3)
function TenCards() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" fontWeight="700" fontSize="15" textAnchor="middle" fill="#59483C">
      <g transform="rotate(-8 13 20)">
        <rect x="4" y="8" width="18" height="24" rx="4" fill="#F8DD8A" stroke="#8C6B52" strokeWidth="1.6" />
        <text x="13" y="25.5">7</text>
      </g>
      <g transform="rotate(8 27 21)">
        <rect x="18" y="9" width="18" height="24" rx="4" fill="#AAD2EA" stroke="#8C6B52" strokeWidth="1.6" />
        <text x="27" y="26.5">3</text>
      </g>
    </svg>
  );
}

// 별 걸기 그림: 줄에 걸린 별
function StarOnLine() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      <path d="M3 32 H37 M4 27 V37 M36 27 V37 M25 32 V22" stroke="#8C6B52" strokeWidth="2" strokeLinecap="round" />
      <path d="M25 3 l2.9 6 l6.6 .9 l-4.8 4.5 l1.2 6.5 l-5.9 -3.2 l-5.9 3.2 l1.2 -6.5 l-4.8 -4.5 l6.6 -.9 z" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

// 저울 맞추기 그림: 반듯한 저울
function LittleScale() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#8C6B52" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="M20 8 V34 M12 35 H28 M5 10 H35 M9 10 L4 23 M9 10 L14 23 M31 10 L26 23 M31 10 L36 23" fill="none" />
      <path d="M3 23 H15 C14 28 4 28 3 23 Z M25 23 H37 C36 28 26 28 25 23 Z" fill="#E3B98C" />
      <circle cx="20" cy="9" r="3.4" fill="#F2C84B" />
      <rect x="6" y="17" width="6" height="6" rx="1.5" fill="#AAD2EA" />
      <rect x="28" y="17" width="6" height="6" rx="1.5" fill="#F8DD8A" />
    </svg>
  );
}

// 숫자판 빈칸 그림: 한 칸이 빈 3×3 판
function LittleBoard() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#8C6B52" strokeWidth="1.4">
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={3 + (i % 3) * 12} y={3 + Math.floor(i / 3) * 12} width="10" height="10" rx="2.5" fill={i === 4 ? '#FFF5DF' : ['#F3C6D2', '#D9D0EC', '#F8DD8A'][Math.floor(i / 3)]} strokeDasharray={i === 4 ? '2.5 2' : undefined} />
      ))}
      <text x="20" y="23.4" textAnchor="middle" fontSize="10" fontWeight="700" fill="#59483C" stroke="none">
        ?
      </text>
    </svg>
  );
}
