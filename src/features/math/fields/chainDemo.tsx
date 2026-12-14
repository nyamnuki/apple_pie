import { createContext, useContext, type ReactNode } from 'react';
import type { LedgerBlock } from '../../ledger/necklace';

// 연습 사슬은 놀이 화면이 단계가 바뀌어도 같은 것을 쓴다. 저장된 장부와는 별개다.
export interface ChainDemoValue {
  current: LedgerBlock[];
  restored: boolean;
  swap: (index: number) => void;
  undo: () => void;
}

const ChainDemoContext = createContext<ChainDemoValue | null>(null);

export const useChainDemo = () => useContext(ChainDemoContext);

export function ChainDemoProvider({ value, children }: { value: ChainDemoValue; children: ReactNode }) {
  return <ChainDemoContext.Provider value={value}>{children}</ChainDemoContext.Provider>;
}
