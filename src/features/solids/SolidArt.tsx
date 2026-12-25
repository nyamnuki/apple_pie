import { type ReactNode } from 'react';
import { THINGS, type Solid, type ThingId } from './solids';

// 데굴데굴 모양의 그림. 모두 100×100 칸에 그린다.

const INK = '#6B5444';
type P = [number, number];
const pts = (list: P[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');

// 비스듬히 본 상자: 가로 w, 깊이 d, 높이 h (가운데에 맞춘다)
const iso = (w: number, d: number, h: number) => {
  const c = 0.866;
  const at = (x: number, y: number, z: number): P => [50 + (x - y) * c - ((w - d) * c) / 2, 50 + (x + y) / 2 - z + h / 2 - (w + d) / 4];
  return {
    at,
    left: [at(0, d, 0), at(w, d, 0), at(w, d, h), at(0, d, h)],
    right: [at(w, 0, 0), at(w, d, 0), at(w, d, h), at(w, 0, h)],
    top: [at(0, 0, h), at(w, 0, h), at(w, d, h), at(0, d, h)],
  };
};
function Box({ size: [w, d, h], fill: [left, right, top], children }: { size: [number, number, number]; fill: [string, string, string]; children?: ReactNode }) {
  const b = iso(w, d, h);
  return (
    <>
      <polygon points={pts(b.left)} fill={left} />
      <polygon points={pts(b.right)} fill={right} />
      <polygon points={pts(b.top)} fill={top} />
      {children}
    </>
  );
}
function Can({ rx, ry, y0, y1, side, top, children }: { rx: number; ry: number; y0: number; y1: number; side: string; top: string; children?: ReactNode }) {
  return (
    <>
      <path d={`M${50 - rx} ${y0} V${y1} A${rx} ${ry} 0 0 0 ${50 + rx} ${y1} V${y0} Z`} fill={side} />
      {children}
      <ellipse cx="50" cy={y0} rx={rx} ry={ry} fill={top} />
    </>
  );
}

const DRAW: Record<ThingId, () => JSX.Element> = {
  beachBall: () => (
    <>
      <circle cx="50" cy="50" r="37" fill="#FFF5DF" />
      <path d="M46 26 C26 24 15 38 13.5 55 C22 52 36 42 46 26 Z" fill="#E0796B" />
      <path d="M46 26 C44 46 50 66 63 84 C78 78 87 62 87 50 C72 48 56 40 46 26 Z" fill="#8FC1E8" />
      <path d="M46 26 C36 42 22 52 13.5 55 C15 72 32 87 50 87 C38 68 42 44 46 26 Z" fill="#F2C84B" />
      <circle cx="50" cy="50" r="37" fill="none" />
      <circle cx="46" cy="26" r="5" fill="#FFF8EA" />
    </>
  ),
  marble: () => (
    <>
      <circle cx="50" cy="50" r="31" fill="#A9D3EC" />
      <path d="M28 60 C40 34 58 72 73 41 C74 60 50 82 28 60 Z" fill="#5E8FC4" strokeWidth="1.4" />
      <ellipse cx="39" cy="34" rx="8" ry="5" transform="rotate(-32 39 34)" fill="#FFFFFF" stroke="none" opacity="0.85" />
    </>
  ),
  melon: () => (
    <>
      <circle cx="50" cy="52" r="37" fill="#8FC27A" />
      <path d="M50 15 C40 30 42 74 50 89 M31 21 C17 38 19 68 33 85 M69 21 C83 38 81 68 67 85" fill="none" stroke="#3F7A48" strokeWidth="6" strokeLinecap="round" />
      <path d="M50 15 C49 9 53 7 58 9" fill="none" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  orange: () => (
    <>
      <circle cx="50" cy="53" r="34" fill="#F2A24B" />
      <path d="M50 20 C57 8 71 9 75 16 C67 25 57 24 50 20 Z" fill="#8FC27A" />
      {[[36, 48], [46, 66], [62, 46], [66, 62], [30, 62], [52, 38]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.6" fill="#C9772B" stroke="none" />
      ))}
    </>
  ),
  gift: () => {
    const b = iso(46, 46, 42);
    const band = '#F8DD8A';
    return (
      <Box size={[46, 46, 42]} fill={['#E58C9B', '#CB6E80', '#F6B9C3']}>
        <polygon points={pts([b.at(18, 46, 0), b.at(28, 46, 0), b.at(28, 46, 42), b.at(18, 46, 42)])} fill={band} />
        <polygon points={pts([b.at(46, 18, 0), b.at(46, 28, 0), b.at(46, 28, 42), b.at(46, 18, 42)])} fill="#E9C25E" />
        <polygon points={pts([b.at(18, 0, 42), b.at(28, 0, 42), b.at(28, 46, 42), b.at(18, 46, 42)])} fill={band} />
        <polygon points={pts([b.at(0, 18, 42), b.at(46, 18, 42), b.at(46, 28, 42), b.at(0, 28, 42)])} fill={band} />
      </Box>
    );
  },
  dice: () => {
    const b = iso(44, 44, 44);
    const dots = (list: P[], k: string) => list.map(([x, y]) => <circle key={`${k}${x}-${y}`} cx={x} cy={y} r="3.6" fill="#C65F55" stroke="none" />);
    return (
      <Box size={[44, 44, 44]} fill={['#FFF5DF', '#EAD9BC', '#FFFBF0']}>
        {dots([b.at(22, 22, 44)], 't')}
        {dots([b.at(11, 44, 33), b.at(22, 44, 22), b.at(33, 44, 11)], 'l')}
        {dots([b.at(44, 11, 11), b.at(44, 33, 11), b.at(44, 11, 33), b.at(44, 33, 33)], 'r')}
      </Box>
    );
  },
  crate: () => {
    const b = iso(48, 44, 38);
    const line = (p: P, q: P) => `M${p.map((n) => n.toFixed(1)).join(' ')} L${q.map((n) => n.toFixed(1)).join(' ')}`;
    return (
      <Box size={[48, 44, 38]} fill={['#D9A066', '#B97F48', '#EBC08C']}>
        <path
          d={[
            ...[12.7, 25.3].map((z) => line(b.at(0, 44, z), b.at(48, 44, z))),
            ...[12.7, 25.3].map((z) => line(b.at(48, 0, z), b.at(48, 44, z))),
            ...[16, 32].map((x) => line(b.at(x, 0, 38), b.at(x, 44, 38))),
          ].join(' ')}
          fill="none"
          strokeWidth="1.8"
        />
      </Box>
    );
  },
  book: () => {
    const b = iso(56, 42, 18);
    return (
      <Box size={[56, 42, 18]} fill={['#5E8FC4', '#FFF5DF', '#7FB0DE']}>
        <polygon points={pts([b.at(14, 12, 18), b.at(42, 12, 18), b.at(42, 24, 18), b.at(14, 24, 18)])} fill="#F8DD8A" strokeWidth="1.6" />
        <path d={[5, 9, 13].map((z) => `M${b.at(56, 2, z).join(' ')} L${b.at(56, 40, z).join(' ')}`).join(' ')} fill="none" strokeWidth="0.9" />
      </Box>
    );
  },
  tin: () => (
    <Can rx={28} ry={9} y0={24} y1={78} side="#D8DDE2" top="#EEF1F3">
      <path d="M22 37 A28 9 0 0 0 78 37 V68 A28 9 0 0 1 22 68 Z" fill="#E0796B" />
      <circle cx="50" cy="61" r="9.5" fill="#F8C9A0" strokeWidth="1.6" />
    </Can>
  ),
  drum: () => (
    <Can rx={35} ry={12} y0={33} y1={70} side="#D9655A" top="#FFF5DF">
      <path d="M15 41 L25 74 L38 49 L50 82 L62 49 L75 74 L85 41" fill="none" stroke="#FFF5DF" strokeWidth="3" strokeLinejoin="round" />
      <path d="M15 33 V41 A35 12 0 0 0 85 41 V33 A35 12 0 0 1 15 33 Z" fill="#F2C84B" />
    </Can>
  ),
  paper: () => (
    <>
      <Can rx={30} ry={11} y0={28} y1={76} side="#FFFBF0" top="#FFFFFF" />
      <ellipse cx="50" cy="28" rx="11" ry="4.2" fill="#C99B6A" />
      <path d="M80 34 V74" fill="none" strokeDasharray="3 4" strokeWidth="1.4" />
    </>
  ),
  log: () => (
    <>
      <path d="M26 30 H74 A10 20 0 0 1 74 70 H26 Z" fill="#B97F48" />
      <path d="M42 41 H60 M50 50 H72 M40 60 H58" fill="none" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="26" cy="50" rx="11" ry="20" fill="#F0CF9E" />
      <ellipse cx="26" cy="50" rx="6.5" ry="12" fill="none" strokeWidth="1.6" />
      <ellipse cx="26" cy="50" rx="2.5" ry="4.5" fill="none" strokeWidth="1.4" />
    </>
  ),
};

const PLAIN: Record<Solid, () => JSX.Element> = {
  ball: () => (
    <>
      <circle cx="50" cy="50" r="36" fill="#F3C48A" />
      <ellipse cx="38" cy="34" rx="10" ry="6" transform="rotate(-32 38 34)" fill="#FFF5DF" stroke="none" />
    </>
  ),
  box: () => <Box size={[46, 46, 42]} fill={['#E3A35C', '#C5813E', '#F6C88B']} />,
  can: () => <Can rx={30} ry={11} y0={27} y1={75} side="#F3C48A" top="#FBE3BF" />,
};

const Frame = ({ className, children }: { className?: string; children: ReactNode }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true" stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
    {children}
  </svg>
);
export function ThingArt({ id, className }: { id: ThingId; className?: string }) {
  return <Frame className={className}>{DRAW[id]()}</Frame>;
}
export function PlainArt({ solid, className }: { solid: Solid; className?: string }) {
  return <Frame className={className}>{PLAIN[solid]()}</Frame>;
}

// 구멍으로 보기: 모양을 크게 그려 두고 그 모양만의 곳이 구멍에 들어오게 한다
//  - 공은 어디를 봐도 둥근 테두리만, 상자는 곧은 모서리가 만나는 곳, 둥근기둥은 둥근 테두리와 곧은 선이 만나는 곳
const HOLES: Record<Solid, readonly P[]> = {
  ball: [[28, 28], [72, 30], [30, 72]],
  box: [[50, 52], [50, 24], [82, 32]],
  can: [[26, 32], [74, 72], [74, 32]],
};
const HOLE = 26;
export function PeekArt({ solid, view, open }: { solid: Solid; view: number; open: boolean }) {
  const [x, y] = HOLES[solid][view % HOLES[solid].length];
  return (
    <svg viewBox="-12 -12 124 124" className="h-full max-h-[260px] min-h-0 w-full flex-1" aria-hidden="true" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" data-solids-peek={open ? 'open' : 'hole'}>
      <rect x="-9" y="-9" width="118" height="118" rx="14" fill="#FFF8EA" />
      {PLAIN[solid]()}
      <path
        d={`M5 -9 H95 A14 14 0 0 1 109 5 V95 A14 14 0 0 1 95 109 H5 A14 14 0 0 1 -9 95 V5 A14 14 0 0 1 5 -9 Z M${x - HOLE} ${y} a${HOLE} ${HOLE} 0 1 0 ${HOLE * 2} 0 a${HOLE} ${HOLE} 0 1 0 ${-HOLE * 2} 0 Z`}
        fillRule="evenodd"
        fill="#B9A6D6"
        opacity={open ? 0.12 : 1}
      />
    </svg>
  );
}

const COLOR: Record<ThingId, string> = { beachBall: '#E0796B', marble: '#A9D3EC', melon: '#8FC27A', orange: '#F2A24B', gift: '#E58C9B', dice: '#FFF5DF', crate: '#D9A066', book: '#7FB0DE', tin: '#E0796B', drum: '#D9655A', paper: '#FFFBF0', log: '#B97F48' };

// 옆에서 본 상자 (비탈에 딱 붙어 놓이게). 책만 납작하다
function SideBox({ id }: { id: ThingId }) {
  const h = id === 'book' ? 15 : 36;
  return (
    <>
      <path d={`M-18 ${-h} l9 -8 h36 l-9 8 Z`} fill="#FFF5DF" />
      <path d={`M18 0 V${-h} l9 -8 v${h} Z`} fill={COLOR[id]} />
      <path d={`M-18 0 V${-h} H18 V0 Z`} fill={COLOR[id]} />
      {id === 'gift' && <path d="M-4 0 V-36 H4 V0 Z" fill="#F8DD8A" strokeWidth="1.6" />}
      {id === 'dice' && [[-8, -28], [0, -18], [8, -8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="#C65F55" stroke="none" />)}
      {id === 'crate' && <path d="M-18 -12 H18 M-18 -24 H18" fill="none" strokeWidth="1.6" />}
      {id === 'book' && <path d="M-12 -7.5 H12" fill="none" stroke="#F8DD8A" strokeWidth="3" />}
    </>
  );
}

// 비탈: 놓은 물건이 공이나 눕힌 둥근기둥이면 굴러 내려가고, 상자는 그대로 있다. 둥근기둥은 세운 것도 위에 하나 서 있다
//  - 기본 자리는 다 굴러간 뒤다: 움직임 줄이기에서는 처음부터 그 모습이 보인다
export function SlopeArt({ id, label }: { id: ThingId | null; label?: string }) {
  const solid = id && THINGS[id];
  const size = 0.52;
  return (
    <svg viewBox="2 6 296 160" className="h-full max-h-[300px] min-h-0 w-full flex-1" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" data-solids-slope={id ?? ''} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <path d="M8 66 H84 L226 142 H292 V160 H8 Z" fill="#CFE3B4" />
      <path d="M8 66 H84 L226 142 H292" fill="none" stroke="#6F9A54" strokeWidth="4" strokeLinecap="round" />
      {id && solid === 'box' && (
        <g key={id} transform="translate(124 87.5) rotate(28.2)">
          <SideBox id={id} />
        </g>
      )}
      {id && solid === 'can' && <g transform={`translate(${34 - 50 * size} ${66 - (id === 'log' ? 71 : 88) * size}) scale(${size})`}>{id === 'log' ? <Can rx={22} ry={8} y0={22} y1={63} side={COLOR.log} top="#F0CF9E" /> : DRAW[id]()}</g>}
      {id && solid !== 'box' && (
        <g key={id} transform="translate(256 122)">
          <g className="solid-roll">
            {solid === 'can' && (
              <path d="M-14 -14 L2 -26 A20 20 0 0 1 30 2 L14 14 Z" fill={COLOR[id]} />
            )}
            <g className="solid-spin">
              {solid === 'ball' ? (
                <g transform={`scale(${size}) translate(-50 -50)`}>{DRAW[id]()}</g>
              ) : (
                <>
                  <circle r="20" fill={id === 'log' || id === 'paper' ? '#F0CF9E' : COLOR[id]} />
                  <circle r="11" fill="#FFF5DF" strokeWidth="1.8" />
                  <path d="M0 -20 V-11" />
                </>
              )}
            </g>
          </g>
        </g>
      )}
    </svg>
  );
}
