'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Pencil, Paperclip } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch, resolveReceiptUrl } from '@/lib/api';
import { formatPaise, formatDate } from '@/lib/currency';
import type { ExpensesListResponse, ExpenseCategory } from '@/types';

export default function ExpensesPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();
  const router = useRouter();

  const [data, setData] = useState<ExpensesListResponse | null>(null);
  const [pageState, setPageState] = useState({ branch: activeBranch, page: 1 });
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');

  const page = pageState.branch === activeBranch ? pageState.page : 1;

  const queryParams = new URLSearchParams();
  if (activeBranch !== 'all') queryParams.set('branchId', activeBranch);
  if (search.trim()) queryParams.set('search', search.trim());
  if (scopeFilter) queryParams.set('scope', scopeFilter);
  if (categoryFilter) queryParams.set('category', categoryFilter);
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  queryParams.set('sortBy', 'expenseDate');
  queryParams.set('sortOrder', 'desc');
  const queryKey = queryParams.toString();
  const loading = loadedQuery !== queryKey;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    apiFetch<ExpensesListResponse>(`/expenses?${queryKey}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load expenses');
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

  const categories: ExpenseCategory[] = ['PETROL', 'INSURANCE', 'MECHANICAL', 'SERVICE', 'CLEANING', 'TRANSPORT', 'DOCUMENTATION', 'ADVERTISEMENT', 'OFFICE', 'OTHER'];

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">Expenses</h1>
            <p className="text-sm text-neutral-400">
              {data ? `${data.total} expense${data.total !== 1 ? 's' : ''}` : ''}
              {data && data.totalAmountPaise > 0 ? ` · Total: ${formatPaise(data.totalAmountPaise)}` : ''}
            </p>
          </div>
          <button
            onClick={() => router.push('/expenses/new')}
            className="inline-flex items-center justify-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition-colors w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 flex-wrap">
          <div className="relative w-full sm:flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input type="text" placeholder="Search description..." value={search} onChange={(e) => { setSearch(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <select value={scopeFilter} onChange={(e) => { setScopeFilter(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300">
              <option value="">All Scopes</option>
              <option value="VEHICLE">Vehicle</option>
              <option value="GENERAL">General</option>
            </select>
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <input type="date" aria-label="Start date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-2.5 sm:px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300" />
            <input type="date" aria-label="End date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPageState({ branch: activeBranch, page: 1 }); }} className="w-full sm:w-auto min-w-0 text-sm border border-neutral-200 rounded-lg px-2.5 sm:px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300" />
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 text-sm text-red-600">{error}</div>}

        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16"><div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" /></div>
          ) : !data || data.items.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No expenses found</p>
            </div>
          ) : (
            <>
              {/* Mobile card list */}
              <div className="md:hidden divide-y divide-neutral-100">
                {data.items.map((exp) => (
                  <div key={exp._id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-neutral-200 text-neutral-700 bg-neutral-50">
                          {exp.category}
                        </span>
                        {exp.vehicleId ? (
                          <Link
                            href={`/vehicles/${exp.vehicleId._id}`}
                            className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 hover:underline truncate max-w-[140px]"
                          >
                            {exp.vehicleId.registrationNumber}
                          </Link>
                        ) : (
                          <span className="text-[11px] text-neutral-400">General</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-sm font-semibold text-neutral-900">
                          {formatPaise(exp.amount)}
                        </span>
                        <Link
                          href={`/expenses/${exp._id}/edit`}
                          aria-label="Edit expense"
                          className="p-2 -mr-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                    <p className="text-sm text-neutral-800 break-words">
                      {exp.description}
                    </p>
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-neutral-400">
                      <span>{formatDate(exp.expenseDate)}</span>
                      {exp.branchId?.name && (
                        <>
                          <span>·</span>
                          <span>{exp.branchId.name}</span>
                        </>
                      )}
                      {exp.paidBy?.name && (
                        <>
                          <span>·</span>
                          <span>Paid by {exp.paidBy.name}</span>
                        </>
                      )}
                      {exp.receiptUrl && (
                        <>
                          <span>·</span>
                          <a
                            href={resolveReceiptUrl(exp.receiptUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-neutral-600 hover:text-neutral-900 underline"
                          >
                            <Paperclip className="w-3 h-3" /> Receipt
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/50">
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Category</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500">Description</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden md:table-cell">Branch</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden lg:table-cell">Vehicle</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-500 hidden sm:table-cell">Paid By</th>
                    <th className="text-right px-4 py-3 font-medium text-neutral-500">Amount</th>
                    <th className="text-right px-4 py-3 font-medium text-neutral-500">Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((exp) => (
                    <tr key={exp._id} className="border-b border-neutral-50 hover:bg-neutral-50/50 transition-colors">
                      <td className="px-4 py-3 text-neutral-600">{formatDate(exp.expenseDate)}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full border border-neutral-200 text-neutral-600">{exp.category}</span>
                      </td>
                      <td className="px-4 py-3 text-neutral-700 max-w-[200px] truncate">{exp.description}</td>
                      <td className="px-4 py-3 text-neutral-600 hidden md:table-cell">{exp.branchId?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-neutral-600 hidden lg:table-cell">
                        {exp.vehicleId ? (
                          <Link href={`/vehicles/${exp.vehicleId._id}`} className="font-mono text-xs hover:underline">{exp.vehicleId.registrationNumber}</Link>
                        ) : (
                          <span className="text-xs text-neutral-300">General</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 hidden sm:table-cell">{exp.paidBy?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-medium text-neutral-900">{formatPaise(exp.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {exp.receiptUrl && (
                            <a
                              href={resolveReceiptUrl(exp.receiptUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View Receipt"
                              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded inline-block"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <Link href={`/expenses/${exp._id}/edit`} className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded inline-block">
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-100">
              <p className="text-xs text-neutral-400">Page {data.page} of {data.totalPages}</p>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => setPageState({ branch: activeBranch, page: Math.max(1, page - 1) })} className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50">Prev</button>
                <button disabled={page >= data.totalPages} onClick={() => setPageState({ branch: activeBranch, page: page + 1 })} className="text-xs px-3 py-1 border border-neutral-200 rounded-md disabled:opacity-40 hover:bg-neutral-50">Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
