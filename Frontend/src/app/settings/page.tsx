'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranches } from '@/hooks/use-branches';
import { apiFetch } from '@/lib/api';
import { formatDate, toDateInputValue } from '@/lib/currency';
import type { ProfitRule } from '@/types';

export default function SettingsPage() {
  const { loading: authLoading } = useRequireAuth();
  const { branches } = useBranches();

  const [rules, setRules] = useState<ProfitRule[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [branchId, setBranchId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(toDateInputValue(null));
  const [raziPct, setRaziPct] = useState('');
  const [nadeemPct, setNadeemPct] = useState('');
  const [companyPct, setCompanyPct] = useState('');
  const [saving, setSaving] = useState(false);

  const loadRules = useCallback(async () => {
    try {
      const res = await apiFetch<ProfitRule[]>('/profit-rules');
      setRules(res);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load profit rules',
      );
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<ProfitRule[]>('/profit-rules')
      .then((res) => {
        if (!cancelled) {
          setRules(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load profit rules',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading]);

  const sumPct =
    (Number(raziPct) || 0) +
    (Number(nadeemPct) || 0) +
    (Number(companyPct) || 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSuccess('');

    if (!branchId) {
      setError('Please select a branch.');
      return;
    }
    if (Math.abs(sumPct - 100) > 1e-6) {
      setError('Percentages must sum to exactly 100%.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/profit-rules', {
        method: 'POST',
        body: JSON.stringify({
          branchId,
          effectiveFrom,
          raziPercentage: Number(raziPct),
          nadeemPercentage: Number(nadeemPct),
          companyPercentage: Number(companyPct),
          isActive: true,
        }),
      });
      setRaziPct('');
      setNadeemPct('');
      setCompanyPct('');
      setSuccess('Profit-sharing rule created.');
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create rule');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rule: ProfitRule) => {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/profit-rules/${rule._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !rule.isActive }),
      });
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update rule');
    }
  };

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">
            Settings · Profit Sharing Rules
          </h1>
          <p className="text-sm text-neutral-400">
            Configure branch-specific profit sharing percentages with effective
            dates. Historical finalized sales remain immutable.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {/* Branch Rules List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((branch) => {
            const branchRules = rules.filter(
              (r) => r.branchId?._id === branch._id,
            );
            return (
              <div
                key={branch._id}
                className="bg-white border border-neutral-100 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900">
                    {branch.name} ({branch.code})
                  </h2>
                  <span className="text-xs text-neutral-400">
                    {branchRules.length} rule
                    {branchRules.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {!loaded ? (
                  <p className="text-xs text-neutral-400">Loading...</p>
                ) : branchRules.length === 0 ? (
                  <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg p-3">
                    No profit-sharing rule configured yet for {branch.name}. Add
                    a rule below before finalizing profitable sales in this
                    branch.
                  </p>
                ) : (
                  <ul className="divide-y divide-neutral-50 text-xs">
                    {branchRules.map((r) => (
                      <li
                        key={r._id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium text-neutral-900">
                            Razi {r.raziPercentage}% · Nadeem{' '}
                            {r.nadeemPercentage}% · Company{' '}
                            {r.companyPercentage}%
                          </p>
                          <p className="text-neutral-400">
                            Effective from {formatDate(r.effectiveFrom)}
                          </p>
                        </div>
                        <button
                          onClick={() => handleToggleActive(r)}
                          className={`px-2 py-1 rounded border text-[11px] font-medium ${
                            r.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                          }`}
                        >
                          {r.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Add New Rule Form */}
        <form
          onSubmit={handleCreate}
          className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-neutral-900">
            Add Profit Sharing Rule
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Branch *
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                required
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
              >
                <option value="">Select branch</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Effective From *
              </label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                required
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Razi % *
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={raziPct}
                onChange={(e) => setRaziPct(e.target.value)}
                required
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Nadeem % *
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={nadeemPct}
                onChange={(e) => setNadeemPct(e.target.value)}
                required
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Company Fund % *
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={companyPct}
                onChange={(e) => setCompanyPct(e.target.value)}
                required
                className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span
              className={`text-xs font-medium ${
                Math.abs(sumPct - 100) <= 1e-6
                  ? 'text-emerald-600'
                  : 'text-neutral-500'
              }`}
            >
              Total: {sumPct}% (must equal 100%)
            </span>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Rule'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
