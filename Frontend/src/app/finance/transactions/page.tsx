'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, RotateCcw, AlertTriangle, Paperclip } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useBranch } from '@/providers/branch-provider';
import { apiFetch, resolveReceiptUrl } from '@/lib/api';
import { formatDate, formatPaise } from '@/lib/currency';
import type {
  PaginatedResponse,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '@/types';

export default function TransactionsPage() {
  const { loading: authLoading } = useRequireAuth();
  const { activeBranch } = useBranch();

  const [data, setData] = useState<PaginatedResponse<Transaction> | null>(null);
  const [pageState, setPageState] = useState({ branch: activeBranch, page: 1 });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Reversal modal
  const [reversingTx, setReversingTx] = useState<Transaction | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [submittingReversal, setSubmittingReversal] = useState(false);

  const page = pageState.branch === activeBranch ? pageState.page : 1;

  const queryParams = new URLSearchParams();
  if (activeBranch !== 'all') queryParams.set('branchId', activeBranch);
  if (search.trim()) queryParams.set('search', search.trim());
  if (typeFilter) queryParams.set('type', typeFilter);
  if (statusFilter) queryParams.set('status', statusFilter);
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  const queryKey = queryParams.toString();
  const loading = loadedQuery !== queryKey;

  const loadTransactions = useCallback(async () => {
    try {
      const res = await apiFetch<PaginatedResponse<Transaction>>(
        `/transactions?${queryKey}`,
      );
      setData(res);
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load transactions',
      );
    } finally {
      setLoadedQuery(queryKey);
    }
  }, [queryKey]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    apiFetch<PaginatedResponse<Transaction>>(`/transactions?${queryKey}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load transactions',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedQuery(queryKey);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, queryKey]);

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingTx || submittingReversal) return;
    if (!reversalReason.trim()) {
      setError('Reversal reason is required.');
      return;
    }

    setSubmittingReversal(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/transactions/${reversingTx._id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reversalReason: reversalReason.trim() }),
      });
      setSuccess(`Transaction ${reversingTx.transactionNumber} reversed.`);
      setReversingTx(null);
      setReversalReason('');
      await loadTransactions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to reverse transaction',
      );
    } finally {
      setSubmittingReversal(false);
    }
  };

  if (authLoading) return null;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/finance"
              className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-neutral-900">
                Financial Transactions
              </h1>
              <p className="text-sm text-neutral-400">
                Complete traceable ledger of payments, settlements, and transfers
              </p>
            </div>
          </div>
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

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search tx no, desc, ref..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageState({ branch: activeBranch, page: 1 });
              }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-300"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Types</option>
            <option value="CUSTOMER_SALE_PAYMENT">Customer Sale Payment</option>
            <option value="PARTNER_PROFIT_SETTLEMENT">Partner Profit Settlement</option>
            <option value="PARTNER_REIMBURSEMENT">Partner Reimbursement</option>
            <option value="PARTNER_CAPITAL_CONTRIBUTION">Capital Contribution</option>
            <option value="PARTNER_WITHDRAWAL">Partner Withdrawal</option>
            <option value="COMPANY_FUND_WITHDRAWAL">Company Fund Withdrawal</option>
            <option value="COMPANY_FUND_ADDITION">Company Fund Addition</option>
            <option value="INTERNAL_TRANSFER">Internal Transfer</option>
            <option value="TRANSACTION_REVERSAL">Transaction Reversal</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageState({ branch: activeBranch, page: 1 });
            }}
            className="text-sm border border-neutral-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-300"
          >
            <option value="">All Statuses</option>
            <option value="POSTED">Posted</option>
            <option value="REVERSED">Reversed</option>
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

        {/* Transactions Table */}
        <div className="bg-white border border-neutral-100 rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-5 h-5 border-2 border-neutral-200 border-t-neutral-800 rounded-full animate-spin" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-neutral-400">No transactions found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-left text-xs font-medium text-neutral-400">
                    <th className="px-4 py-3">Tx Number</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Accounts / Parties</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50 text-xs">
                  {data.items.map((tx) => (
                    <tr
                      key={tx._id}
                      className="hover:bg-neutral-50/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-medium text-neutral-900 whitespace-nowrap">
                        {tx.transactionNumber}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                        {formatDate(tx.transactionDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-800">
                          {tx.type.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-neutral-800 max-w-xs truncate">
                        {tx.description}
                        {tx.referenceNumber && (
                          <span className="block text-[11px] text-neutral-400 font-mono">
                            Ref: {tx.referenceNumber}
                          </span>
                        )}
                        {tx.receiptUrl && (
                          <a
                            href={resolveReceiptUrl(tx.receiptUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 underline mt-0.5"
                          >
                            <Paperclip className="w-3 h-3" /> Receipt
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 text-[11px]">
                        {tx.sourceAccountId?.name ?? ''}
                        {tx.destinationAccountId
                          ? ` → ${tx.destinationAccountId.name}`
                          : ''}
                        {tx.partnerUserId && (
                          <span className="block text-neutral-500">
                            Partner: {tx.partnerUserId.name}
                          </span>
                        )}
                        {tx.saleId && (
                          <span className="block text-neutral-500">
                            Buyer: {tx.saleId.buyerName}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-neutral-900 whitespace-nowrap">
                        {formatPaise(tx.amountPaise)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-medium ${
                            tx.status === 'POSTED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {tx.status === 'POSTED' &&
                        tx.type !== 'TRANSACTION_REVERSAL' ? (
                          <button
                            onClick={() => setReversingTx(tx)}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 underline"
                          >
                            <RotateCcw className="w-3 h-3" /> Reverse
                          </button>
                        ) : tx.reversalReason ? (
                          <span
                            title={tx.reversalReason}
                            className="text-neutral-400 text-[11px] cursor-help"
                          >
                            Reversed
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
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

        {/* Reverse Modal */}
        {reversingTx && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleReverse}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-900">
                Reverse Transaction
              </h3>
              <p className="text-xs text-neutral-500">
                Reversing <strong>{reversingTx.transactionNumber}</strong> (
                {formatPaise(reversingTx.amountPaise)}) will invert its account
                balance effects, create a compensating reversal record, and mark
                the original transaction REVERSED.
              </p>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Reversal Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain why this transaction is being reversed..."
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-neutral-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setReversingTx(null);
                    setReversalReason('');
                  }}
                  className="px-4 py-2 text-sm border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReversal}
                  className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  {submittingReversal ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
