import type { BonusScreen } from '../../app/screens';
import { assetUrl } from '../../data/assets/assetRegistry';

// 덤 놀이의 작은 그림 (놀이 목록의 카드와 하루 마무리 화면이 함께 쓴다)
const ART: Record<BonusScreen, () => JSX.Element> = { quick: QuickDots, starLine: StarOnLine, balance: LittleScale, numberBoard: LittleBoard, tenPairs: TenCards, evenPonds: TwoPonds, fillBaskets: AppleBasket, trace: DottedThree, dots: DotStar, cover: CoveredAcorns, coins: CoinPile, frog: FrogMouth, setClock: LittleClock, graph: Bars, sizes: Ribbons, blocks: Rods, story: TellingBubble, cubes: ThreeCubes, solids: ThreeSolids, duckWalk: DuckAndArrows, hearNumber: TalkingApple, butterfly: TwoWings, table: ShapeTable, piece: GapPiece, pie: CutPie, ruler: RulerPencil, train: AppleTrain, cards: NumberCards };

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

// 숫자 따라 그리기 그림: 점선 3과 시작 점
function DottedThree() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" fill="none" strokeLinecap="round">
      <path d="M12 10 C15 3 28 4 27 12 C26.5 17 22 18 19 18 C25 18 30 21 29 28 C28 37 14 37 11 30" stroke="#E9B7C3" strokeWidth="7" />
      <path d="M12 10 C15 3 28 4 27 12 C26.5 17 22 18 19 18 C25 18 30 21 29 28 C28 37 14 37 11 30" stroke="#59483C" strokeWidth="2" strokeDasharray="0.5 4" />
      <circle cx="12" cy="10" r="4" fill="#F2C84B" stroke="#6B5444" strokeWidth="1.5" />
    </svg>
  );
}

// 점 이어 그림 그리기 그림: 반쯤 이은 별
function DotStar() {
  const at = [
    [20, 4],
    [24.5, 14.5],
    [36, 15.5],
    [27.5, 23],
    [30, 34.5],
    [20, 28.5],
    [10, 34.5],
    [12.5, 23],
    [4, 15.5],
    [15.5, 14.5],
  ];
  const line = (list: number[][]) => list.map((q) => q.join(',')).join(' ');
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polygon points={line(at)} fill="#F8DD8A" fillOpacity="0.6" />
      <polyline points={line(at.slice(0, 7))} stroke="#C65F55" strokeWidth="2.4" />
      {at.map(([x, y], i) => (
        <circle key={x + y * 50} cx={x} cy={y} r="2.8" fill={i < 7 ? '#F3C48A' : '#FFF5DF'} stroke="#6B5444" strokeWidth="1.4" />
      ))}
    </svg>
  );
}

// 블록 더미 세기 그림: 블록 셋
function ThreeCubes() {
  const cube = (x: number, y: number) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <path d="M0 0 L8 -4.6 L16 0 L8 4.6 Z" fill="#F6C88B" />
      <path d="M0 0 L8 4.6 V14 L0 9.4 Z" fill="#D98E4A" />
      <path d="M16 0 L8 4.6 V14 L16 9.4 Z" fill="#B9743A" />
    </g>
  );
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.3" strokeLinejoin="round">
      {cube(12, 9)}
      {cube(4, 23)}
      {cube(20, 23)}
    </svg>
  );
}

// 숫자 카드로 수 만들기 그림: 카드 두 장
function NumberCards() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <g transform="rotate(-8 12 21)">
        <rect x="3" y="8" width="17" height="25" rx="3" fill="#F2C84B" />
        <text x="11.5" y="26.5" textAnchor="middle" fontSize="17" fontWeight="700" fill="#59483C" stroke="none">
          7
        </text>
      </g>
      <g transform="rotate(8 28 21)">
        <rect x="20.5" y="8" width="17" height="25" rx="3" fill="#CDE6F5" />
        <text x="29" y="26.5" textAnchor="middle" fontSize="17" fontWeight="700" fill="#59483C" stroke="none">
          3
        </text>
      </g>
    </svg>
  );
}

// 사과 기차 그림: 기관차와 사과를 실은 칸
function AppleTrain() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M2 34 H38 M20 27 H23" fill="none" />
      <rect x="6" y="10" width="4" height="6" fill="#8C6B52" />
      <rect x="3" y="16" width="10" height="13" rx="2.5" fill="#E0796B" />
      <rect x="11" y="9" width="9" height="20" rx="1.5" fill="#F2A65A" />
      <circle cx="29" cy="14" r="5" fill="#D9534F" />
      <path d="M29 9 V6" fill="none" />
      <rect x="23" y="16" width="14" height="13" rx="2" fill="#FBE7B2" />
      <circle cx="8" cy="31" r="3" fill="#59483C" />
      <circle cx="16" cy="31" r="3" fill="#59483C" />
      <circle cx="26.5" cy="31" r="3" fill="#59483C" />
      <circle cx="33.5" cy="31" r="3" fill="#59483C" />
    </svg>
  );
}

// 자로 길이 재기 그림: 자와 연필
function RulerPencil() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      <rect x="4" y="9" width="5" height="8" rx="1" fill="#E79A92" />
      <rect x="9" y="9" width="15" height="8" fill="#F2C14E" />
      <path d="M24 9 L32 13 L24 17 Z" fill="#F7E3C0" />
      <rect x="2" y="21" width="36" height="12" rx="2" fill="#FBE7B2" />
      <path d="M4 21 V27 M11 21 V25 M18 21 V25 M25 21 V25 M32 21 V27" fill="none" />
    </svg>
  );
}

// 파이 똑같이 나누기 그림: 반으로 나눈 둥근 파이
function CutPie() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M18 5 A15 15 0 0 0 18 35 Z" fill="#F7D9A8" />
      <path d="M22 5 A15 15 0 0 1 22 35 Z" fill="#F7D9A8" />
      <circle cx="11.5" cy="20" r="2.6" fill="#D9604F" />
      <circle cx="28.5" cy="20" r="2.6" fill="#D9604F" />
    </svg>
  );
}

// 빠진 조각 찾기 그림: 한 칸이 빈 벽과 조각
function GapPiece() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M2 4 H26 V20 H18 V28 H2 Z" fill="#C9B6E4" />
      <path d="M10 4 V28 M18 4 V20 M2 12 H26 M2 20 H18" fill="none" />
      <path d="M30 14 H38 V38 H22 V30 H30 Z" fill="#F2C14E" />
      <path d="M30 22 H38 M30 30 H38 M30 30 V38" fill="none" />
    </svg>
  );
}

// 그림 표 채우기 그림: 한 칸이 빈 표
function ShapeTable() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="2" y="2" width="36" height="36" rx="4" fill="#FFF8EA" strokeWidth="2" />
      <path d="M20 2 V38 M2 20 H38" />
      <circle cx="11" cy="11" r="5.2" fill="#E0796B" />
      <rect x="24.2" y="6.2" width="9.6" height="9.6" fill="#E0796B" />
      <circle cx="11" cy="29" r="5.2" fill="#8FC1E8" />
      <rect x="24.2" y="24.2" width="9.6" height="9.6" fill="none" strokeDasharray="2.4 2" />
    </svg>
  );
}

// 나비 날개 똑같이 그림: 점이 똑같은 두 날개
function TwoWings() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12 C14 2 2 3 2.5 12 C3 19 9 21 12 21 C6 22 4 28 7 33 C11 38 18 33 19 25 Z" fill="#F6C88B" />
      <path d="M21 12 C26 2 38 3 37.5 12 C37 19 31 21 28 21 C34 22 36 28 33 33 C29 38 22 33 21 25 Z" fill="#F6C88B" />
      <path d="M20 9 V31 M20 9 L16.5 4 M20 9 L23.5 4" fill="none" strokeWidth="2.4" />
      <circle cx="9.5" cy="11.5" r="3.4" fill="#E0796B" />
      <circle cx="30.5" cy="11.5" r="3.4" fill="#E0796B" />
      <circle cx="11.5" cy="28.5" r="2.6" fill="#8FC1E8" />
      <circle cx="28.5" cy="28.5" r="2.6" fill="#8FC1E8" />
    </svg>
  );
}

// 번호 사과 따기 그림: 소리가 나는 번호 사과
function TalkingApple() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 9 C15.5 6 16.5 4 18.5 3" fill="none" strokeWidth="2" />
      <path d="M16 10 C11 6 2 8 2 20 C2 30 9 36.5 13 36 C15 35.6 15 35 16 35 C17 35 17 35.6 19 36 C23 36.5 30 30 30 20 C30 8 21 6 16 10 Z" fill="#E0796B" />
      <ellipse cx="16" cy="22" rx="10.5" ry="7" fill="#FFF8EA" strokeWidth="1.2" />
      <text x="16" y="26" textAnchor="middle" fontSize="11" fontWeight="700" fill="#59483C" stroke="none">23</text>
      <path d="M32.5 16 q3 4 0 8 M36 13 q5 7 0 14" fill="none" stroke="#2B6796" strokeWidth="2.2" />
    </svg>
  );
}

// 아기 오리 길 찾기 그림: 오리와 꺾인 화살표
function DuckAndArrows() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      <image href={assetUrl('items/duck.png')} x="1" y="1" width="18" height="18" />
      <path d="M21 10 H31 V25" fill="none" stroke="#2B6796" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 23.5 H37.5 L31 31 Z" fill="#2B6796" stroke="#2B6796" strokeWidth="1.5" strokeLinejoin="round" />
      <ellipse cx="13" cy="31" rx="10.5" ry="6.5" fill="#8FC1E8" stroke="#6B5444" strokeWidth="1.5" />
      <path d="M7 31 q3 -3 6 0 t6 0" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

// 데굴데굴 모양 그림: 상자 위의 공과 둥근기둥
function ThreeSolids() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <circle cx="20" cy="10.5" r="7.5" fill="#E0796B" />
      <path d="M4 23 L11.5 19 L19 23 L11.5 27 Z" fill="#F6C88B" />
      <path d="M4 23 L11.5 27 V36 L4 32 Z" fill="#D98E4A" />
      <path d="M19 23 L11.5 27 V36 L19 32 Z" fill="#B9743A" />
      <path d="M23 23 V33 A6.5 2.6 0 0 0 36 33 V23 Z" fill="#8FC1E8" />
      <ellipse cx="29.5" cy="23" rx="6.5" ry="2.6" fill="#CFE6F5" />
    </svg>
  );
}

// 이야기 셈 그림: 말풍선 속 더하기와 빼기
function TellingBubble() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5 H31 a5 5 0 0 1 5 5 V22 a5 5 0 0 1 -5 5 H19 L11 35 V27 H9 a5 5 0 0 1 -5 -5 V10 a5 5 0 0 1 5 -5 Z" fill="#FFF8EA" />
      <path d="M9.5 16 H17.5 M13.5 12 V20" stroke="#C9772B" strokeWidth="2.6" />
      <path d="M22.5 16 H30.5" stroke="#4F7FB5" strokeWidth="2.6" />
    </svg>
  );
}

// 막대로 더하고 빼기 그림: 10막대 둘과 낱개 셋
function Rods() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.2">
      {[6, 14].map((x) => (
        <g key={x}>
          <rect x={x} y="5" width="6" height="30" rx="1" fill="#F2A65A" />
          <path d={[8, 11, 14, 17, 20, 23, 26, 29, 32].map((y) => `M${x} ${y} H${x + 6}`).join(' ')} strokeWidth="0.7" />
        </g>
      ))}
      {[29, 21, 13].map((y) => (
        <rect key={y} x="26" y={y} width="6" height="6" rx="1" fill="#8FB8E0" />
      ))}
    </svg>
  );
}

// 크기대로 차례차례 그림: 길이가 다른 리본 셋
function Ribbons() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5">
      <rect x="4" y="6" width="32" height="7" rx="2.5" fill="#E58A7B" />
      <rect x="4" y="17" width="22" height="7" rx="2.5" fill="#F2C14E" />
      <rect x="4" y="28" width="12" height="7" rx="2.5" fill="#C9B3E6" />
    </svg>
  );
}

// 과수원 그래프 그림: 높이가 다른 막대 셋
function Bars() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#6B5444" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="6" y="19" width="8" height="15" rx="1.5" fill="#E58A7B" />
      <rect x="16" y="8" width="8" height="26" rx="1.5" fill="#C9D36B" />
      <rect x="26" y="25" width="8" height="9" rx="1.5" fill="#8FA5DE" />
      <path d="M3.5 34.5 H36.5" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

// 시계 맞추기 그림 (바늘 색은 놀이 화면과 같다)
function LittleClock() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="#B9855A" stroke="#6B5444" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="13.5" fill="#FFF8EA" />
      <path d="M20 8.5 V10.5 M31.5 20 H29.5 M20 31.5 V29.5 M8.5 20 H10.5" stroke="#6B5444" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 20 V11" stroke="#2B6796" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 20 H26" stroke="#B0432F" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// 개구리 입은 어느 쪽? 그림
function FrogMouth() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" fontWeight="700" textAnchor="middle" fill="#3F342C">
      <path d="M13 12 L28 21 L13 30" fill="none" stroke="#4F7A3A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23" cy="12" r="3.6" fill="#FFFDF6" stroke="#4F7A3A" strokeWidth="1.6" />
      <circle cx="23" cy="12" r="1.4" />
      <text x="7" y="25" fontSize="12">8</text>
      <text x="35" y="25" fontSize="12">5</text>
    </svg>
  );
}

// 동전으로 딱 맞게 그림
function CoinPile() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" fontWeight="700" textAnchor="middle" fill="#3F342C">
      <circle cx="26" cy="13" r="10.5" fill="#DFE4E8" stroke="#6F7B86" strokeWidth="1.5" />
      <text x="26" y="16.2" fontSize="9">50</text>
      <circle cx="13" cy="26" r="10" fill="#E9AE84" stroke="#9A5B38" strokeWidth="1.5" />
      <text x="13" y="29.2" fontSize="9">10</text>
      <circle cx="29.5" cy="30" r="8" fill="#E9AE84" stroke="#9A5B38" strokeWidth="1.5" />
      <text x="29.5" y="32.7" fontSize="7.6">10</text>
    </svg>
  );
}

// 바구니 속 도토리 그림
function CoveredAcorns() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      <path d="M18 18 Q26 0 34 18" fill="none" stroke="#6B5444" strokeWidth="2" />
      <path d="M14 17 L17.5 36 H34.5 L38 17 Z" fill="#C98B5E" stroke="#6B5444" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15.4 24 H36.6 M16.6 30 H35.4 M26 17 V36" stroke="#6B5444" strokeOpacity="0.45" strokeWidth="1.3" />
      <image href={assetUrl('items/acorn.png')} x="1" y="8" width="13" height="13" />
      <image href={assetUrl('items/acorn.png')} x="0" y="22" width="13" height="13" />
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

// 오리 연못 맞추기 그림: 오리가 똑같이 든 두 연못
function TwoPonds() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true">
      {[2, 21].map((x) => (
        <g key={x}>
          <rect x={x} y="6" width="17" height="28" rx="7" fill="#AAD2EA" stroke="#8C6B52" strokeWidth="1.6" />
          <image href={assetUrl('items/duck.png')} x={x + 2} y="7.5" width="13" height="13" />
          <image href={assetUrl('items/duck.png')} x={x + 2} y="19.5" width="13" height="13" />
        </g>
      ))}
    </svg>
  );
}

// 사과 똑같이 넣기 그림: 사과 세 개가 든 바구니
function AppleBasket() {
  return (
    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true" stroke="#8C6B52" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M7 19 C7 1 33 1 33 19" fill="none" />
      <path d="M3 19 H37 L33.5 34 C33 36 32 37 30.5 37 H9.5 C8 37 7 36 6.5 34 Z" fill="#E3B98C" />
      {[5.5, 14.5, 23.5].map((x) => (
        <image key={x} href={assetUrl('items/apple.png')} x={x} y="21.5" width="11" height="11" />
      ))}
    </svg>
  );
}
