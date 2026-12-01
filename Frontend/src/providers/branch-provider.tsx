'use client';

import React, { createContext, useContext, useState } from 'react';
import { Branch, BranchFilter } from '@/types';

interface BranchContextValue {
  activeBranch: BranchFilter;
  setActiveBranch: (branch: BranchFilter) => void;
  branches: Branch[];
  setBranches: (branches: Branch[]) => void;
}

const BranchContext = createContext<BranchContextValue | null>(null);

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const [activeBranch, setActiveBranch] = useState<BranchFilter>('all');
  const [branches, setBranches] = useState<Branch[]>([]);

  return (
    <BranchContext.Provider
      value={{ activeBranch, setActiveBranch, branches, setBranches }}
    >
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch(): BranchContextValue {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error('useBranch must be used inside BranchProvider');
  return ctx;
}
