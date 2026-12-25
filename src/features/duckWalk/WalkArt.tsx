import { assetUrl } from '../../data/assets/assetRegistry';
import type { Dir, WalkRound } from './duckWalk';

const EDGE = '#6B5444';
const CELL = 44;
// 쪽마다 다른 색: 글을 못 읽어도 화살표를 구별하기 쉽게
export const DIR_COLOR: Record<Dir, string> = { left: '#8A5FA8', up: '#2B6796', down: '#B0432F', right: '#4F7A3A' };
const TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };

export function ArrowArt({ dir, className }: { dir: Dir; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path transform={`rotate(${TURN[dir]} 12 12)`} d="M12 3 L20.5 12 H15.5 V21 H8.5 V12 H3.5 Z" fill={DIR_COLOR[dir]} stroke="#FFF8EA" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

const at = (r: WalkRound, cell: number) => ({ x: 4 + (cell % r.cols) * CELL, y: 4 + Math.floor(cell / r.cols) * CELL });

// 판: 풀밭 칸, 돌, 연못, 사과, 오리. trail: 발자국을 찍을 칸들, bump: 막힌 자리에서 오리에게 노란 테두리
export function WalkBoard({ round, duck, trail = [], eaten = false, home = false, bump = false, className }: { round: WalkRound; duck: number; trail?: readonly number[]; eaten?: boolean; home?: boolean; bump?: boolean; className?: string }) {
  const { cols, rows } = round;
  const d = at(round, duck);
  const steps = [...new Set(trail)].filter((c) => c !== duck);
  return (
    <svg viewBox={`0 0 ${cols * CELL + 8} ${rows * CELL + 8}`} className={className} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="1.5" y="1.5" width={cols * CELL + 5} height={rows * CELL + 5} rx="10" fill="#8FB070" stroke={EDGE} strokeWidth="2" />
      {Array.from({ length: cols * rows }, (_, i) => {
        const { x, y } = at(round, i);
        return <rect key={i} x={x + 1.5} y={y + 1.5} width={CELL - 3} height={CELL - 3} rx="7" fill={((i % cols) + Math.floor(i / cols)) % 2 === 0 ? '#EAF0C9' : '#DDE8B4'} />;
      })}
      {round.rocks.map((c) => {
        const { x, y } = at(round, c);
        return (
          <g key={c} data-walk-rock={c} transform={`translate(${x} ${y})`} stroke={EDGE} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M6 35 C4 24 11 13 20 12 C31 10 40 22 38 35 C33 39 11 39 6 35 Z" fill="#B9B2AA" />
            <path d="M14 24 C15 19 19 17 23 17" fill="none" stroke="#E4DFD9" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      })}
      <g transform={`translate(${at(round, round.goal).x} ${at(round, round.goal).y})`}>
        <ellipse cx="22" cy="24" rx="19" ry="16" fill="#8FC1E8" stroke={EDGE} strokeWidth="1.8" />
        <path d="M11 21 q4 -4 8 0 t8 0 M17 30 q4 -4 8 0 t8 0" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </g>
      {steps.map((c) => {
        const { x, y } = at(round, c);
        return (
          <g key={c} data-walk-step={c} fill="#E0863C">
            <circle cx={x + 16} cy={y + 34} r="3" />
            <circle cx={x + 25} cy={y + 36} r="3" />
          </g>
        );
      })}
      {round.apple >= 0 && !eaten && <image href={assetUrl('items/apple.png')} x={at(round, round.apple).x + 8} y={at(round, round.apple).y + 6} width="28" height="28" />}
      <g data-walk-duck={duck} style={{ transform: `translate(${d.x}px, ${d.y}px)`, transition: 'transform 0.3s ease-in-out' }}>
        {(bump || home) && <circle cx="22" cy="22" r="20" fill={home ? '#F8DD8A' : 'none'} fillOpacity="0.7" stroke={home ? EDGE : '#B0432F'} strokeWidth="2" strokeDasharray={home ? undefined : '4 3'} />}
        <image href={assetUrl('items/duck.png')} x="5" y="4" width="34" height="34" />
      </g>
    </svg>
  );
}
