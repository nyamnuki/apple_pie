import { PICTURES, type PictureId, type Spot } from './dots';

// 다 이은 그림: 점을 이은 모양에 색을 채우고, 그림마다 눈·창문 같은 것을 덧그린다. 좌표는 dots.ts 의 칸(200×140)과 같다
const INK = '#6B5444';
const FILL: Record<PictureId, string> = {
  star: '#F8DD8A',
  house: '#F5D0AD',
  fish: '#AAD2EA',
  boat: '#F3C6D2',
  heart: '#E88F83',
  mushroom: '#E88F83',
  cat: '#F3C48A',
  apple: '#E0796B',
  crown: '#F2C84B',
};

const Eye = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="4" fill={INK} />;
const Smile = ({ x, y, w = 9 }: { x: number; y: number; w?: number }) => <path d={`M${x - w} ${y} Q${x} ${y + w} ${x + w} ${y}`} fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />;

const EXTRA: Record<PictureId, () => JSX.Element> = {
  star: () => (
    <>
      <Eye x={90} y={74} />
      <Eye x={110} y={74} />
      <Smile x={100} y={83} />
    </>
  ),
  house: () => (
    <>
      <path d="M32 55 H168" stroke={INK} strokeWidth="2.5" />
      <rect x="86" y="82" width="28" height="41" rx="4" fill="#A9714B" stroke={INK} strokeWidth="2.5" />
      <circle cx="107" cy="104" r="2.5" fill="#F2C84B" />
      {[48, 128].map((x) => (
        <g key={x} fill="#AAD2EA" stroke={INK} strokeWidth="2.5">
          <rect x={x} y="74" width="24" height="24" rx="3" />
          <path d={`M${x + 12} 74 V98 M${x} 86 H${x + 24}`} />
        </g>
      ))}
    </>
  ),
  fish: () => (
    <>
      <Eye x={46} y={64} />
      <path d="M70 44 Q82 72 70 100" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M96 58 q10 14 0 28 M118 58 q10 14 0 28" fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  boat: () => (
    <>
      <path d="M17 88 H183 L156 123 H44 Z" fill="#C98B5E" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M100 20 V88" stroke={INK} strokeWidth="3" />
      <path d="M20 132 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#7FB2D0" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  heart: () => (
    <>
      <Eye x={84} y={66} />
      <Eye x={116} y={66} />
      <Smile x={100} y={76} />
    </>
  ),
  mushroom: () => (
    <>
      <path d="M72 74 Q100 82 128 74 L132 123 H68 Z" fill="#FFF5DF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      {[
        [64, 50, 8],
        [100, 38, 9],
        [138, 52, 8],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#FFF5DF" />
      ))}
      <Eye x={91} y={94} />
      <Eye x={109} y={94} />
      <Smile x={100} y={101} w={7} />
    </>
  ),
  cat: () => (
    <>
      <Eye x={78} y={72} />
      <Eye x={122} y={72} />
      <path d="M95 84 H105 L100 90 Z" fill="#E88F83" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M100 90 q-7 9 -14 2 M100 90 q7 9 14 2" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M44 82 L66 86 M46 98 L67 94 M156 82 L134 86 M154 98 L133 94" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  apple: () => (
    <>
      <path d="M100 36 Q98 20 106 8" fill="none" stroke="#8C6B52" strokeWidth="5" strokeLinecap="round" />
      <path d="M106 18 Q122 2 136 12 Q124 26 106 18 Z" fill="#9DB874" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 56 Q44 70 50 86" fill="none" stroke="#FFF5DF" strokeOpacity="0.8" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  crown: () => (
    <>
      <path d="M36 104 H164" stroke={INK} strokeWidth="2.5" />
      {[
        [66, '#E0796B'],
        [100, '#7FB2D0'],
        [134, '#B79AD0'],
      ].map(([x, c]) => (
        <circle key={x} cx={x} cy="90" r="8" fill={String(c)} stroke={INK} strokeWidth="2" />
      ))}
    </>
  ),
};

export const points = (spots: readonly Spot[]) => spots.map((q) => `${q.x},${q.y}`).join(' ');

export default function PictureArt({ id }: { id: PictureId }) {
  const Extra = EXTRA[id];
  return (
    <g data-dots-picture={id}>
      <polygon points={points(PICTURES[id])} fill={FILL[id]} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <Extra />
    </g>
  );
}
