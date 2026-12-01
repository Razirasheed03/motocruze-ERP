'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatDate, formatPaise } from '@/lib/currency';
import type { SalesPaginatedResponse, SaleStatus, Vehicle } from '@/types';

const STATUS_BADGE: Record<SaleStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  FINALIZED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REVERSED: 'bg-neutral-100 text-neutral-500 border-neutral-200',
};

export default function SalesPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();
  const router = useRouter();

  const [data, setData] = useState<SalesPaginatedResponse | null>(null);
  const [pageState, setPageState] = useState({ branch: activeBranch, page: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [profitFilter, setProfitFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');

  const page = pageState.branch === activeBranch ? pageState.page : 1;

  const queryParams = new URLSearchParams();
  if (activeBranch !== 'all') queryParams.set('branchId', activeBranch);
  if (search.trim()) queryParams.set('search', search.trim());
  if (statusFilter) queryParams.set('status', statusFilter);
  if (profitFilter) queryParams.set('profitFilter', profitFilter);
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  queryParams.set('sortBy', 'saleDate');
  queryParams.set('sortOrder', 'desc');
  const queryKey = queryParams.toString();
  const loading = loadedQuery !== queryKey;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<SalesPaginatedResponse>(`/sales?${queryKey}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load sales');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedQuery(queryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, queryKey]);

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">Sales</h1>
            <p className="text-sm text-neutral-400">
              {data ? `${data.total} sale${data.total !== 1 ? 's' : ''}` : ''}
            </p>
          </div>
          <button
            onClick={() => router.push('/sales/new')}
            className="inline-flex items-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition-colors"
          >
            <Plus className="w-4 h-4" /> New Sale
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search buyer, reg no., make/model..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageState({ branch: activeBranch, page: 1 });
              }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="FINALIZED">Finalized</option>
            <option value="REVERSED">Reversed</option>
          </select>
          <select
            value={profitFilter}
            onChange={(e) => {
              setProfitFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Outcomes</option>
            <option value="profit">Profitable</option>
            <option value="loss">Loss (Review)</option>
            <option value="breakeven">Breakeven</option>
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No sales found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-xs font-medium text-neutral-400">
                    <th className="px-4 py-3">Sale Date</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3 text-right">Sale Price</th>
                    <th className="px-4 py-3 text-right">Investment</th>
                    <th className="px-4 py-3 text-right">Profit / Loss</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.items.map((sale) => {
                    const v = sale.vehicleId as Vehicle;
                    const snap = sale.snapshot;
                    const profit = snap?.profitPaise;

                    return (
                      <tr
                        key={sale._id}
                        className="hover:bg-neutral-50/60 transition-colors"
                      >
                        <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                          <Link
                            href={`/sales/${sale._id}`}
                            className="hover:underline font-medium text-neutral-900"
                          >
                            {formatDate(sale.saleDate)}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/sales/${sale._id}`}
                            className="block hover:underline"
                          >
                            <span className="font-mono text-xs font-semibold text-neutral-900">
                              {v?.registrationNumber ?? '—'}
                            </span>
                            <span className="block text-xs text-neutral-500">
                              {v?.make} {v?.model} ({v?.manufacturingYear})
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-neutral-600">
                          {sale.branchId?.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          {sale.buyerName}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-neutral-900 whitespace-nowrap">
                          {formatPaise(sale.salePrice)}
                        </td>
                        <td className="px-4 py-3 text-right text-neutral-600 whitespace-nowrap">
                          {snap ? formatPaise(snap.totalInvestmentPaise) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-medium whitespace-nowrap">
                          {profit === undefined ? (
                            <span className="text-neutral-400">Pending</span>
                          ) : profit > 0 ? (
                            <span className="text-emerald-600">
                              +{formatPaise(profit)}
                            </span>
                          ) : profit < 0 ? (
                            <span className="text-red-600">
                              {formatPaise(profit)}
                            </span>
                          ) : (
                            <span className="text-neutral-500">₹0</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_BADGE[sale.status]}`}
                          >
                            {sale.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100 text-xs text-neutral-500">
              <span>
                Page {data.page} of {data.totalPages} ({data.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() =>
                    setPageState({ branch: activeBranch, page: page - 1 })
                  }
                  className="px-3 py-1 border border-neutral-200 rounded hover:bg-neutral-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= data.totalPages}
                  onClick={() =>
                    setPageState({ branch: activeBranch, page: page + 1 })
                  }
                  className="px-3 py-1 border border-neutral-200 rounded hover:bg-neutral-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
