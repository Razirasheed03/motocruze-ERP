'use client';

import { useEffect } from 'react';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { Branch } from '@/types';

export function useBranches() {
  const { branches, setBranches, activeBranch, setActiveBranch } = useBranch();

  useEffect(() => {
    if (branches.length === 0) {
      apiFetch<Branch[]>('/branches')
        .then(setBranches)
        .catch(() => {/* silent fail */});
    }
  }, [branches.length, setBranches]);

  return { branches, activeBranch, setActiveBranch };
}
