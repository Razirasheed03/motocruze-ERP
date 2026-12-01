'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { StatCard } from '@/components/dashboard/stat-card';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatPaise } from '@/lib/currency';
import type {
  ReportSummary,
  ReconciliationResponse,
  FinanceOverviewResponse,
} from '@/types';

export default function ReportsPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch, branches } = useBranch();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [recon, setRecon] = useState<ReconciliationResponse | null>(null);
  const [overview, setOverview] = useState<FinanceOverviewResponse | null>(
    null,
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const params = new URLSearchParams();
  if (activeBranch && activeBranch !== 'all') {
    params.set('branchId', activeBranch);
  }
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  const queryKey = params.toString();
  const loading = loadedKey !== queryKey;

  const branchQuery =
    activeBranch && activeBranch !== 'all'
      ? `?branchId=${activeBranch}`
      : '';

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    Promise.all([
      apiFetch<ReportSummary>(`/reports/sales-summary?${queryKey}`),
      apiFetch<ReconciliationResponse>(
        `/finance/reconciliation${branchQuery}`,
      ),
      apiFetch<FinanceOverviewResponse>(
        `/finance/overview${branchQuery}`,
      ),
    ])
      .then(([salesRes, reconRes, overviewRes]) => {
        if (!cancelled) {
          setSummary(salesRes);
          setRecon(reconRes);
          setOverview(overviewRes);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load reports',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(queryKey);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, queryKey, branchQuery]);

  if (authLoading) return null;

  const branchLabel =
    activeBranch === 'all'
      ? 'All Branches'
      : branches.find((b) => b._id === activeBranch)?.name ?? 'Branch';

  const totalPartnerPayable =
    overview?.partnerBalances.reduce(
      (sum, p) => sum + p.totalNetPayablePaise,
      0,
    ) ?? 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">
              Reports &amp; Reconciliation
            </h1>
            <p className="text-sm text-neutral-400">
              {branchLabel} · Sales, profit and financial health summary
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
            />
            <span className="text-xs text-neutral-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Sales & Profit Summary */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Sales &amp; Profit Summary
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Finalized Sales"
              value={loading ? '—' : summary?.salesCount ?? 0}
              note="Completed sales"
            />
            <StatCard
              label="Sale Revenue"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.totalSaleRevenuePaise ?? 0)
              }
              note="Total finalized sale price"
            />
            <StatCard
              label="Total Investment"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.totalInvestmentPaise ?? 0)
              }
              note="Purchase + eligible expenses"
            />
            <StatCard
              label="Realized Profit"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.totalRealizedProfitPaise ?? 0)
              }
              note="Positive profit sales"
            />
            <StatCard
              label="Losses (Review)"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.totalLossesPaise ?? 0)
              }
              note="Not auto-allocated"
            />
          </div>
        </div>

        {/* Profit Sharing Breakdown */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Profit Sharing Breakdown
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Razi Share"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.raziAllocatedPaise ?? 0)
              }
              note="Allocated (not yet settled)"
            />
            <StatCard
              label="Nadeem Share"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.nadeemAllocatedPaise ?? 0)
              }
              note="Allocated (not yet settled)"
            />
            <StatCard
              label="Company Fund Share"
              value={
                loading
                  ? '—'
                  : formatPaise(summary?.companyAllocatedPaise ?? 0)
              }
              note="Allocated (not yet settled)"
            />
          </div>
        </div>

        {/* Financial Health */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Financial Health
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Total Cash"
              value={
                loading
                  ? '—'
                  : formatPaise(overview?.totalCashPaise ?? 0)
              }
              note="Physical cash drawers"
            />
            <StatCard
              label="Total Bank / UPI"
              value={
                loading
                  ? '—'
                  : formatPaise(overview?.totalBankPaise ?? 0)
              }
              note="Bank & online balances"
            />
            <StatCard
              label="Customer Receivables"
              value={
                loading
                  ? '—'
                  : formatPaise(overview?.totalReceivablesPaise ?? 0)
              }
              note="Outstanding on vehicle sales"
            />
            <StatCard
              label="Partner Payables"
              value={loading ? '—' : formatPaise(totalPartnerPayable)}
              note="Profit share + reimbursements"
            />
            <StatCard
              label="Company Fund"
              value={
                loading
                  ? '—'
                  : formatPaise(
                      overview?.companyFund?.balancePaise ?? 0,
                    )
              }
              note="Retained company profit"
            />
          </div>
        </div>

        {/* Account Reconciliation */}
        <div className="bg-white border border-neutral-100 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">
              Account Reconciliation
            </h2>
            {recon && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                  recon.allReconciled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {recon.allReconciled
                  ? '✓ All Reconciled'
                  : '⚠ Discrepancies Found'}
              </span>
            )}
          </div>

          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !recon || recon.reconciliations.length === 0 ? (
            <p className="text-xs text-neutral-400 py-6 text-center">
              No accounts to reconcile.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-neutral-400">
                    <th className="py-2 pr-3">Account</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3 text-right">Opening</th>
                    <th className="py-2 pr-3 text-right">Credits</th>
                    <th className="py-2 pr-3 text-right">Debits</th>
                    <th className="py-2 pr-3 text-right">Computed</th>
                    <th className="py-2 pr-3 text-right">Actual</th>
                    <th className="py-2 pr-3 text-right">Discrepancy</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {recon.reconciliations.map((r) => (
                    <tr key={r.accountId} className="hover:bg-neutral-50/60">
                      <td className="py-2.5 pr-3 font-medium text-neutral-900">
                        {r.accountName}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600">
                        {r.accountType}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-neutral-600 whitespace-nowrap">
                        {formatPaise(r.openingBalancePaise)}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-emerald-600 whitespace-nowrap">
                        +{formatPaise(r.totalCreditsPaise)}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-red-600 whitespace-nowrap">
                        −{formatPaise(r.totalDebitsPaise)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                        {formatPaise(r.computedBalancePaise)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                        {formatPaise(r.actualCurrentBalancePaise)}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-semibold whitespace-nowrap ${
                          r.discrepancyPaise === 0
                            ? 'text-neutral-400'
                            : 'text-red-600'
                        }`}
                      >
                        {formatPaise(r.discrepancyPaise)}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                            r.isReconciled
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {r.isReconciled ? 'OK' : 'MISMATCH'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
