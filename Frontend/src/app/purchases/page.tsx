'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Eye, Pencil } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch } from '@/lib/api';
import { formatPaise, formatDate } from '@/lib/currency';
import type { Purchase, PaginatedResponse } from '@/types';

export default function PurchasesPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();
  const router = useRouter();

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [total, setTotal] = useState(0);
  const [pageState, setPageState] = useState({ branch: activeBranch, page: 1 });
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');

  const page = pageState.branch === activeBranch ? pageState.page : 1;

  const queryParams = new URLSearchParams();
  if (activeBranch !== 'all') queryParams.set('branchId', activeBranch);
  if (search.trim()) queryParams.set('search', search.trim());
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  queryParams.set('sortBy', 'purchaseDate');
  queryParams.set('sortOrder', 'desc');
  const queryKey = queryParams.toString();
  const loading = loadedQuery !== queryKey;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<PaginatedResponse<Purchase>>(`/purchases?${queryKey}`)
      .then((res) => {
        if (!cancelled) {
          setPurchases(res.items);
          setTotal(res.total);
          setTotalPages(res.totalPages);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load purchases');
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
            <h1 className="text-xl font-semibold text-neutral-900">Purchases</h1>
            <p className="text-sm text-neutral-400">{total} purchase{total !== 1 ? 's' : ''}</p>
          </div>
          <button
            onClick={() => router.push('/purchases/new')}
            className="inline-flex items-center justify-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition-colors w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> New Purchase
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
          <div className="relative w-full sm:flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input type="text" placeholder="Search vehicle, seller..." value={search} onChange={(e) => { setSearch(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <input type="date" aria-label="Start date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-2.5 sm:px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300" />
            <input type="date" aria-label="End date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-2.5 sm:px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300" />
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>}

        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No purchases found</p>
              <p className="text-xs text-neutral-300 mt-1">Record your first vehicle purchase to get started.</p>
            </div>
          ) : (
            <>
              {/* Mobile card list */}
              <div className="md:hidden divide-y divide-neutral-100">
                {purchases.map((p) => {
                  const v = p.vehicleId as { registrationNumber?: string; make?: string; model?: string; _id?: string };
                  return (
                    <div key={p._id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-medium text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded">
                              {v?.registrationNumber ?? '—'}
                            </span>
                            {v?.make && (
                              <span className="text-sm font-medium text-neutral-900 truncate">
                                {v.make} {v.model}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-neutral-900 shrink-0">
                          {formatPaise(p.purchasePrice)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-neutral-400 min-w-0">
                          <span>{formatDate(p.purchaseDate)}</span>
                          {p.sellerName && (
                            <>
                              <span>·</span>
                              <span className="truncate">{p.sellerName}</span>
                            </>
                          )}
                          {p.branchId?.name && (
                            <>
                              <span>·</span>
                              <span>{p.branchId.name}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Link
                            href={`/purchases/${p._id}`}
                            aria-label="View purchase"
                            className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <Link
                            href={`/purchases/${p._id}/edit`}
                            aria-label="Edit purchase"
                            className="p-2 -mr-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/50">
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Vehicle</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden md:table-cell">Branch</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden sm:table-cell">Seller</th>
                    <th className="text-right px-4 py-3 font-medium text-neutral-500">Price</th>
                    <th className="text-right px-4 py-3 font-medium text-neutral-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((p) => {
                    const v = p.vehicleId as { registrationNumber?: string; make?: string; model?: string; _id?: string };
                    return (
                      <tr key={p._id} className="border-b border-neutral-50 hover:bg-neutral-50/50 transition-colors">
                        <td className="px-4 py-3 text-neutral-600">{formatDate(p.purchaseDate)}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-neutral-500">{v?.registrationNumber ?? '—'}</span>
                          {v?.make && <span className="text-neutral-700 ml-2">{v.make} {v.model}</span>}
                        </td>
                        <td className="px-4 py-3 text-neutral-600 hidden md:table-cell">{p.branchId?.name ?? '—'}</td>
                        <td className="px-4 py-3 text-neutral-600 hidden sm:table-cell">{p.sellerName}</td>
                        <td className="px-4 py-3 text-right font-medium text-neutral-900">{formatPaise(p.purchasePrice)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link href={`/purchases/${p._id}`} className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded"><Eye className="w-3.5 h-3.5" /></Link>
                            <Link href={`/purchases/${p._id}/edit`} className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded"><Pencil className="w-3.5 h-3.5" /></Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100">
              <p className="text-xs text-neutral-400">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => setPageState({ branch: activeBranch, page: Math.max(1, page - 1) })} className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50">Prev</button>
                <button disabled={page >= totalPages} onClick={() => setPageState({ branch: activeBranch, page: page + 1 })} className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50">Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
