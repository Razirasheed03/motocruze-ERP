'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/providers/auth-provider';
import { useBranch } from '@/providers/branch-provider';
import { StatCard } from '@/components/dashboard/stat-card';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise } from '@/lib/currency';
import type { DashboardSummary } from '@/types';

export default function DashboardPage() {
  const { user } = useAuth();
  const { activeBranch, branches } = useBranch();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const loading = loadedKey !== activeBranch;

  useEffect(() => {
    let cancelled = false;
    const query =
      activeBranch && activeBranch !== 'all' ? `?branchId=${activeBranch}` : '';

    apiFetch<DashboardSummary>(`/dashboard/summary${query}`)
      .then((res) => {
        if (!cancelled) {
          setSummary(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load dashboard',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(activeBranch);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBranch]);

  const branchLabel =
    activeBranch === 'all'
      ? 'All Branches'
      : branches.find((b) => b._id === activeBranch)?.name ?? 'Branch';

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            suppressHydrationWarning
            className="text-xl font-semibold text-neutral-900"
          >
            {greeting}
            {user ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p suppressHydrationWarning className="text-sm text-neutral-400 mt-0.5">
            {branchLabel} ·{' '}
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/purchases/new"
            className="text-xs font-medium bg-neutral-900 text-white px-3 py-2 rounded-lg hover:bg-neutral-800 transition-colors"
          >
            + New Purchase
          </Link>
          <Link
            href="/expenses/new"
            className="text-xs font-medium border border-neutral-200 text-neutral-700 px-3 py-2 rounded-lg hover:bg-neutral-50 transition-colors"
          >
            + Add Expense
          </Link>
          <Link
            href="/sales/new"
            className="text-xs font-medium border border-neutral-200 text-neutral-700 px-3 py-2 rounded-lg hover:bg-neutral-50 transition-colors"
          >
            + New Sale
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Available Vehicles"
          value={loading ? '—' : summary?.availableVehicles ?? 0}
          note={
            summary && summary.availableVehicles > 0
              ? 'Ready for sale'
              : 'No available vehicles'
          }
        />
        <StatCard
          label="Total Vehicles"
          value={loading ? '—' : summary?.totalVehicles ?? 0}
          note="Across inventory"
        />
        <StatCard
          label="Purchase Investment"
          value={
            loading
              ? '—'
              : formatPaise(summary?.totalPurchaseInvestmentPaise ?? 0)
          }
          note="Total vehicle purchases"
        />
        <StatCard
          label="Vehicle Expenses"
          value={
            loading
              ? '—'
              : formatPaise(summary?.totalVehicleExpensesPaise ?? 0)
          }
          note="Vehicle-linked expenses"
        />
      </div>

      {/* Sales & Profit Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Sales"
          value={loading ? '—' : summary?.totalSales ?? 0}
          note="Finalized sales"
        />
        <StatCard
          label="Sale Revenue"
          value={
            loading ? '—' : formatPaise(summary?.totalSaleRevenuePaise ?? 0)
          }
          note="Finalized sale total"
        />
        <StatCard
          label="Realized Profit"
          value={
            loading ? '—' : formatPaise(summary?.totalRealizedProfitPaise ?? 0)
          }
          note="Positive profit sales"
        />
        <StatCard
          label="Losses for Review"
          value={
            loading ? '—' : formatPaise(summary?.totalVehicleLossesPaise ?? 0)
          }
          note="Recorded vehicle losses"
        />
      </div>

      {/* Recent Purchases, Recent Expenses & Recent Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-100 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Recent Purchases
            </h3>
            <Link
              href="/purchases"
              className="text-xs text-neutral-400 hover:text-neutral-700"
            >
              View all
            </Link>
          </div>
          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !summary || summary.recentPurchases.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-neutral-400">No purchases yet</p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-50">
              {summary.recentPurchases.map((p) => {
                const v = p.vehicleId as {
                  _id?: string;
                  registrationNumber?: string;
                  make?: string;
                  model?: string;
                };
                return (
                  <li key={p._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/purchases/${p._id}`}
                        className="text-sm font-medium text-neutral-800 hover:underline block truncate"
                      >
                        {v?.make} {v?.model}{' '}
                        <span className="font-mono text-xs text-neutral-400">
                          {v?.registrationNumber}
                        </span>
                      </Link>
                      <p className="text-xs text-neutral-400">
                        {formatDate(p.purchaseDate)} · {p.branchId?.name ?? '—'}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-neutral-900 shrink-0">
                      {formatPaise(p.purchasePrice)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="bg-white border border-neutral-100 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Recent Expenses
            </h3>
            <Link
              href="/expenses"
              className="text-xs text-neutral-400 hover:text-neutral-700"
            >
              View all
            </Link>
          </div>
          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !summary || summary.recentExpenses.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-neutral-400">No expenses yet</p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-50">
              {summary.recentExpenses.map((exp) => (
                <li key={exp._id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-800 truncate">
                      {exp.description}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {formatDate(exp.expenseDate)} · {exp.category} ·{' '}
                      {exp.vehicleId
                        ? exp.vehicleId.registrationNumber
                        : 'General'}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-neutral-900 shrink-0">
                    {formatPaise(exp.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-neutral-100 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-neutral-900">
              Recent Sales
            </h3>
            <Link
              href="/sales"
              className="text-xs text-neutral-400 hover:text-neutral-700"
            >
              View all
            </Link>
          </div>
          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-4 h-4 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !summary || !summary.recentSales || summary.recentSales.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-neutral-400">No finalized sales yet</p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-50">
              {summary.recentSales.map((s) => {
                const v = s.vehicleId as {
                  _id?: string;
                  registrationNumber?: string;
                  make?: string;
                  model?: string;
                };
                return (
                  <li key={s._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/sales/${s._id}`}
                        className="text-sm font-medium text-neutral-800 hover:underline block truncate"
                      >
                        {v?.make} {v?.model}{' '}
                        <span className="font-mono text-xs text-neutral-400">
                          {v?.registrationNumber}
                        </span>
                      </Link>
                      <p className="text-xs text-neutral-400">
                        {formatDate(s.saleDate)} · {s.branchId?.name ?? '—'}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-neutral-900 shrink-0">
                      {formatPaise(s.salePrice)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
